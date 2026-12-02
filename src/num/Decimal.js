export default class Decimal {
    static #maxIntDigits = 10000;
    static #maxDecDigits = 100;
    static #fatal = true;
    
    #intPart = new Uint8Array();
    #decPart = new Uint8Array();
    #isPositive = true;
    
    static setMaxIntDigits(digits = 10000) {
        if (digits < 2) throw new RangeError('Amount of maximum integer-part digits should not be less than 2 digits.');
        if (!Number.isInteger(digits)) throw new Error('Amount of maximum integer-part digits should be integer number.');
        
        this.#maxIntDigits = digits;
    }
    
    static getMaxIntDigits() {
        return this.#maxIntDigits;
    }
    
    static getMaxDecDigits() {
        return this.#maxDecDigits;
    }

    static setMaxDecDigits(digits = 10000) {
        if (digits < 2) throw new RangeError('Amount of maximum decimal-part digits should not be less than 2 digits.');
        if (!Number.isInteger(digits)) throw new Error('Amount of maximum decimal-part digits should be integer number.');

        this.#maxDecDigits = digits;
    }
    
    static setFatal(fatal = true) {
        this.#fatal = Boolean(fatal);
    }
    
    static addAbs(a, b) {
        const x = new this(a);
        const y = new this(b);
        const r = new this();
        
        x.abs();
        y.abs();
        r.#isPositive = true;
        
        let increaser = 0;
        let iterResult = 0;

        for (let i = Decimal.getMaxDecDigits() - 1; i >= 0; i--) {
            iterResult = x.#decPart[i] + y.#decPart[i] + increaser;
            r.#decPart[i] = iterResult % 10;
            increaser = iterResult >= 10 ? 1 : 0;
        }

        for (let i = Decimal.getMaxIntDigits() - 1; i >= 0; i--) {
            iterResult = x.#intPart[i] + y.#intPart[i] + increaser;
            r.#intPart[i] = iterResult % 10;
            increaser = iterResult >= 10 ? 1 : 0;
        }

        if (increaser > 0) {
            throw new RangeError('Overflow');
        }
        
        return r;
    }

    static subtractAbs(a, b) {
        const r = new this();

        r.#isPositive = true;

        let minuend = new Decimal(a);
        let subtrahend = new Decimal(b);
        
        minuend.abs();
        subtrahend.abs();
        
        if (subtrahend.toStringFull() > minuend.toStringFull()) {
            [minuend, subtrahend] = [subtrahend, minuend];
        }

        let decreaser = 0;
        let iterResult = 0;

        for (let i = Decimal.getMaxDecDigits() - 1; i >= 0; i--) {
            iterResult = (10 + minuend.#decPart[i]) - subtrahend.#decPart[i] - decreaser;
            minuend.#decPart[i] = iterResult % 10;
            decreaser = iterResult < 10 ? 1 : 0;
        }

        for (let i = Decimal.getMaxIntDigits() - 1; i >= 0; i--) {
            iterResult = (10 + minuend.#intPart[i]) - subtrahend.#intPart[i] - decreaser;
            minuend.#intPart[i] = iterResult % 10;
            decreaser = iterResult < 10 ? 1 : 0;
        }

        r.#intPart = minuend.#intPart;
        r.#decPart = minuend.#decPart;

        return r;
    }
    
    static multiplyAbs(a, b) {
        const iterations = this.#maxIntDigits + this.#maxDecDigits;
        const x = new Uint8Array(iterations);
        const y = new Uint8Array(iterations);
        
        x.set(a.#intPart);
        x.set(a.#decPart, a.#intPart.length);
        y.set(b.#intPart);
        y.set(b.#decPart, b.#intPart.length);
        
        // Multiplication
        const resultsToAdd = [];
        for (
            let indexY = iterations - 1, iterationY = 0;
            indexY >=0;
            indexY--, iterationY++
        ) {
            const resultToAdd = new Uint8Array(iterations*2);
            
            for (
                let indexX = iterations - 1, iterationX = 0, increaser = 0;
                indexX >=0;
                indexX--, iterationX++
            ) {
                const iterResult = x[indexX] * y[indexY] + increaser;
                const resultToAddIndex = resultToAdd.length - 1 - iterationX - iterationY;
                
                resultToAdd[resultToAddIndex] = iterResult % 10;
                increaser = iterResult.toString().length === 2 ? Number(iterResult.toString().split('')[0]) : 0;
                
                if (indexX === 0) {
                    resultToAdd[resultToAddIndex - 1] = increaser;
                }
            }
            
            resultsToAdd.push(resultToAdd);
        }
        
        // Add
        const resultAdd = new Uint8Array(resultsToAdd.pop());

        let increaser = 0;
        while (resultsToAdd.length) {
            const addend = new Uint8Array(resultsToAdd.pop());
            
            let iterResult = 0;

            for (let i = resultAdd.length - 1; i >= 0; i--) {
                iterResult = resultAdd[i] + addend[i] + increaser;
                resultAdd[i] = iterResult % 10;
                increaser = iterResult >= 10 ? 1 : 0;
            }
        }

        const rDecPart = new Uint8Array(a.#decPart.length + b.#decPart.length);
        const rIntPart = new Uint8Array(a.#intPart.length + b.#intPart.length);

        rIntPart.set(resultAdd.subarray(0, rIntPart.length));
        rDecPart.set(resultAdd.subarray(rIntPart.length));
        
        if (Decimal.#fatal && !/^0+$/.test(rIntPart.subarray(0, rIntPart.length / 2).join(''))) {
            throw new RangeError('Overflow');
        }
        
        const result = new Decimal();
        
        result.#intPart.set(rIntPart.subarray(rIntPart.length / 2));
        result.#decPart.set(rDecPart.subarray(0, rDecPart.length / 2));
        result.#isPositive = true;
        
        return result;
    }
    
    static divideAbs(a, b) {
        if (!(a instanceof this)) a = new this(a);
        if (!(b instanceof this)) b = new this(b);
        
        const dividend = new this(a);
        const divisor = new this(b);
        const quotient = new Uint8Array(this.getMaxDecDigits()*2 + this.getMaxDecDigits()*2);
        
        dividend.abs();
        divisor.abs();

        return new Decimal();
    }
    
    constructor(val = 0) {
        if (typeof val === 'number' || typeof val === 'bigint') {
            val = val.toString();
        }
        
        if (val instanceof Decimal) {
            this.#intPart = new Uint8Array(val.#intPart);
            this.#decPart = new Uint8Array(val.#decPart);
            this.#isPositive = val.#isPositive;
            
            return;
        }
        
        if (typeof val !== 'string') throw new TypeError('Decimal should be constructed from other Decimal, number, bigint or numeric string.');
        
        //@todo: Optimize constructing.
        
        val = val.replace(',', '.');
        const numParts = val.split('.');
        
        if (numParts.length > 2) throw new TypeError('Invalid value to constructing Decimal.');
        if (numParts.length === 1) numParts[1] = '';
        
        if (numParts[0][0] === '-') {
            this.#isPositive = false;
            numParts[0] = numParts[0].substring(1);
        }
        
        numParts[0] = numParts[0].padStart(Decimal.getMaxIntDigits(), '0');
        numParts[1] = numParts[1].padEnd(Decimal.getMaxDecDigits(), '0');
        
        this.#intPart = new Uint8Array(Decimal.getMaxIntDigits());
        this.#decPart = new Uint8Array(Decimal.getMaxDecDigits());
        
        for (let i = 0; i < Decimal.getMaxIntDigits(); i++) {
            if (isNaN(Number(numParts[0][i]))) {
                throw new TypeError('Invalid value to constructing Decimal.');
            }
            this.#intPart[i] = Number(numParts[0][i]);
            
        }

        for (let i = 0; i < Decimal.getMaxDecDigits(); i++) {
            if (isNaN(Number(numParts[1][i]))) throw new TypeError('Invalid value to constructing Decimal.');
            this.#decPart[i] = Number(numParts[1][i]);
        }
    }
    
    getIntPart() {
        let int = this.#intPart.join('')
            .replace(/^0+/, '')
            .replace(/^-0+/, '-');
        
        if (!int.length) {
            int = '0';
        } else if (int === '-') {
            int = '-0';
        }
        
        return int;
    }
    
    getIntPartFull() {
        return this.#intPart.join(''); 
    }
    
    getDecPart() {
        return this.#decPart.join('');
    }
    
    isPositive() {
        return this.#isPositive;
    }
    
    isNegative() {
        return !this.#isPositive;
    }
    
    [Symbol.toPrimitive]() {
        return this.toString();
    }
    
    toString() {
        return (!this.#isPositive ? '-' : '') + this.getIntPart()+'.'+this.getDecPart();
    }
    
    toStringFull() {
        return (!this.#isPositive ? '-' : '+') + this.getIntPartFull()+'.'+this.getDecPart();
    }
    
    abs() {
        this.#isPositive = true;
        return this;
    }
    
    add(n) {
        if (!(n instanceof Decimal)) {
            n = new Decimal(n);
        }
        
        return this;
    }
    
    subtract(n) {
        if (!(n instanceof Decimal)) {
            n = new Decimal(n);
        }

        const a = new Decimal(this);
        const b = new Decimal(n);
        a.abs();
        b.abs();
        
        if (!this.#isPositive && n.#isPositive) {
            a.add(b);
            this.#intPart = new Uint8Array(a.#intPart);
            this.#decPart = new Uint8Array(a.#decPart);
            this.#isPositive = false;
            
            return this;
        } else if (this.#isPositive && !n.#isPositive) {
            a.add(b);
            this.#intPart = new Uint8Array(a.#intPart);
            this.#decPart = new Uint8Array(a.#decPart);
            this.#isPositive = true;
            
            return this;
        }
        
        return this;
    }
    
    multiply(n) {
        throw new Error('MethodNotImplemented');
    }
    
    divide(n) {
        throw new Error('MethodNotImplemented');
    }
    
    pow(n, e) {
        throw new Error('MethodNotImplemented');
    }
    
    root(n, e) {
        throw new Error('MethodNotImplemented');
    }
}